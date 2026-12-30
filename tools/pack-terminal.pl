# Saves Finterm's nightly stocks.json and options.json as data/terminal.json, used only when the live files can't be read.
use strict; use JSON::PP; my($st,$op,$out)=@ARGV; sub rd{local $/; open my $f,'<:raw',$_[0] or die; decode_json(<$f>)} my($s,$o)=(rd($st),rd($op)); my $j=JSON::PP->new->canonical->utf8;
my %k=map{my $v=$s->{stocks}{$_};($_=>[@$v[0..8]])} keys %{$s->{stocks}};
open my $f,'>:raw',$out or die; print $f $j->encode({date=>$s->{date},stocks=>\%k,options=>{date=>$o->{date},NIFTY=>$o->{NIFTY}}}); close $f; print scalar(keys %k)." stocks, $s->{date}, options $o->{date}\n";
